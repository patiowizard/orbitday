import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 8080)
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error('PORT must be an integer from 1 through 65535')
}

createApp().listen(port, process.env.HOST ?? '127.0.0.1')
