import http from "node:http";
import { readFile } from "node:fs/promises";
import api from "./api/analyze.js";
http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/api/analyze") {
      try {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 90000) throw Error();
        }
        req.body = JSON.parse(body);
        return await api(req, res);
      } catch {
        res.writeHead(400);
        return res.end("{}");
      }
    }
    const file = path === "/" ? "index.html" : path.slice(1);
    if (!/^[\w-]+\.(html|css|js)$/.test(file)) {
      res.writeHead(404);
      return res.end();
    }
    try {
      res.setHeader(
        "Content-Type",
        { js: "text/javascript", css: "text/css", html: "text/html" }[
          file.split(".").pop()
        ] + "; charset=utf-8",
      );
      res.end(await readFile("public/" + file));
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000"));
