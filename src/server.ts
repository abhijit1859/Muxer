import cluster from "node:cluster";
import { ConfigSchemaType, rootConfigSchema } from "./config-schema";
import http from "http"
import https from "https"
import { workerMessageReplySchema, WorkerMessageReplyType, workerMessageSchema, WortkerMessageType } from "./server-schema";

interface CreateServerConfig {
    port: number;
    workerCount: number;
    config: ConfigSchemaType
}

export async function createServer(config: CreateServerConfig) {
    const { port } = config
    const { workerCount } = config
    if (cluster.isPrimary) {
        console.log("Master process is up")


        for (let i = 0; i < workerCount; i++) {
            cluster.fork({ config: JSON.stringify(config.config) })
            console.log(`master process:worker node spindded ${i}`)
        }

        const server = http.createServer(function (req, res) {
            const index = Math.floor(Math.random() * workerCount)
            const worker = Object.values(cluster.workers!)[index]


            const payload: WortkerMessageType = {
                requestType: 'HTTP',
                headers: req.headers,
                body: null,
                url: `${req.url}`
            }

            worker?.send(JSON.stringify(payload))
            worker?.once('message', async (workerReply: string) => {
                const reply = await workerMessageReplySchema.parseAsync(JSON.parse(workerReply))
                if (reply.errorCode) {
                    res.writeHead(parseInt(reply.errorCode))
                    res.end(reply.error)
                    return
                } else {
                    res.writeHead(200)
                    res.end(reply.data)
                    return
                }
            })
        })
        server.listen(config.port, () => {
            console.log("Muxer is listening")
        })
    } else {
        console.log("worker node")
        const config = await rootConfigSchema.parseAsync(JSON.parse(`${process.env.config}`))
        process.on('message', async (message: string) => {
            const msgValidator = await workerMessageSchema.parseAsync(JSON.parse(message))

            const requstURL = msgValidator.url

            const rule = config.server.rules.find(e => e.path === requstURL)
            console.log(rule)
            if (!rule) {
                const reply: WorkerMessageReplyType = {
                    errorCode: '404',
                    error: 'Rule Not Found'
                }


                if (process.send) {
                    return process.send(JSON.stringify(reply))
                }
            }
            const upstreamID = rule?.upstreams[0]
            const upstream = config.server.upstreams.find(e => e.id === upstreamID)
            if (!upstreamID) {
                const reply: WorkerMessageReplyType = {
                    errorCode: '500',
                    error: 'Upstream Not Found'
                }


                if (process.send) {
                    return process.send(JSON.stringify(reply))
                }
            }
            const target = new URL(upstream!.url)
            const proxyReq = https.request({
                host: target.hostname,
                port: 443,
                path: requstURL,
                method: "GET"
            }, (proxyRes) => {
                let body = "";

                proxyRes.on("data", (chunk) => {
                    body += chunk;
                });

                proxyRes.on("end", () => {
                    const reply: WorkerMessageReplyType = {
                        data: body
                    };

                    process.send?.(JSON.stringify(reply));
                });
            });

            proxyReq.on("error", (err) => {
                console.error("Proxy request error:", err);

                process.send?.(JSON.stringify({
                    errorCode: "500",
                    error: err.message
                }));
            });

            proxyReq.end();
        })



    }
}
