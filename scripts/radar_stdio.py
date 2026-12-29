"""轻量 stdio 启动器。只缓存 SDK 生成的工具目录，首次实际请求交还原始 FastMCP 会话。"""
from __future__ import annotations

import json
import os
import sys


def _catalog_path() -> str:
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "job-radar-tools.json")


async def build_catalog() -> dict:
    """目录只含协议版本、工具定义和登录前的公开说明。"""
    from mcp import types
    from mcp.shared.version import SUPPORTED_PROTOCOL_VERSIONS
    from apply_mcp import mcp

    options = mcp._mcp_server.create_initialization_options()
    first = types.InitializeResult(
        protocolVersion=types.LATEST_PROTOCOL_VERSION,
        capabilities=options.capabilities,
        serverInfo=types.Implementation(name=options.server_name, version=options.server_version),
        instructions=options.instructions,
    )
    return {
        "versions": SUPPORTED_PROTOCOL_VERSIONS,
        "initialize": first.model_dump(by_alias=True, exclude_none=True, mode="json"),
        "tools/list": {"tools": [t.model_dump(by_alias=True, exclude_none=True, mode="json")
                                 for t in await mcp.list_tools()]},
    }


def _reply(rid, *, result=None, error=None):
    response = {"jsonrpc": "2.0", "id": rid}
    if error:
        response["error"] = {"code": error[0], "message": error[1]}
    else:
        response["result"] = result
    sys.stdout.buffer.write((json.dumps(response, ensure_ascii=False) + "\n").encode("utf-8"))
    sys.stdout.buffer.flush()


def serve_catalog():
    """工具发现、根目录变化通知和心跳都不启动网络、数据库或浏览器。"""
    with open(_catalog_path(), encoding="utf-8") as f:
        catalog = json.load(f)
    empty = {"resources/list": "resources", "resources/templates/list": "resourceTemplates",
             "prompts/list": "prompts"}
    handshake = []
    for raw in sys.stdin.buffer:
        if not raw.strip():
            continue
        try:
            msg = json.loads(raw)
        except (ValueError, RecursionError):
            _reply(None, error=(-32700, "Parse error"))
            continue
        if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
            _reply(None, error=(-32600, "Invalid request"))
            continue
        rid, method, args = msg.get("id"), msg["method"], msg.get("params") or {}
        if rid is None:
            if method == "notifications/initialized" and len(handshake) == 1:
                handshake.append(raw)
            # 此时没有运行中请求，也不订阅客户端的文件系统根目录或其他资源。
            continue
        if not isinstance(rid, (str, int)) or isinstance(rid, bool):
            _reply(None, error=(-32600, "Invalid request"))
            continue
        if not isinstance(args, dict):
            _reply(rid, error=(-32602, "Invalid params"))
        elif method == "initialize" and not handshake:
            if not (isinstance(args.get("capabilities"), dict) and isinstance(args.get("clientInfo"), dict)
                    and all(isinstance(args["clientInfo"].get(k), str) for k in ("name", "version"))
                    and isinstance(args.get("protocolVersion"), str)):
                _reply(rid, error=(-32602, "Invalid initialization parameters"))
                continue
            result = catalog["initialize"].copy()
            if args["protocolVersion"] in catalog["versions"]:
                result["protocolVersion"] = args["protocolVersion"]
            handshake.append(raw)
            _reply(rid, result=result)
        elif method == "ping":
            _reply(rid, result={})
        elif len(handshake) != 2:
            _reply(rid, error=(-32600, "Initialization required"))
        elif method == "tools/list":
            _reply(rid, result=catalog[method])
        elif method in empty:
            _reply(rid, result={empty[method]: []})
        elif method == "tools/call":
            return handshake, raw
        else:
            _reply(rid, error=(-32601, "Method not found"))
    return None


async def serve_tools(handshake, pending):
    """首个真实请求只送入 SDK 一次。已答复的初始化消息在进程内恢复，无需额外子进程。"""
    from io import TextIOWrapper
    import anyio
    from mcp.server.stdio import stdio_server
    from apply_mcp import mcp

    source = anyio.wrap_file(TextIOWrapper(sys.stdin.buffer, encoding="utf-8", errors="replace"))
    target = anyio.wrap_file(TextIOWrapper(sys.stdout.buffer, encoding="utf-8"))
    initialized = anyio.Event()

    async def inputs():
        for raw in handshake:
            yield raw.decode("utf-8")
        if handshake:
            await initialized.wait()
        yield pending.decode("utf-8", errors="replace")
        async for line in source:
            yield line

    class Output:
        async def write(self, line):
            if handshake and not initialized.is_set():
                # SDK 返回内部恢复的初始化结果，客户端已收到同一份目录。
                message = json.loads(line)
                if message.get("id") != json.loads(handshake[0])["id"] or "result" not in message:
                    raise RuntimeError("MCP 初始化未完成")
                initialized.set()
                return
            await target.write(line)

        async def flush(self):
            await target.flush()

    server = mcp._mcp_server
    async with stdio_server(stdin=inputs(), stdout=Output()) as (read, write):
        await server.run(read, write, server.create_initialization_options())


def main():
    if sys.argv[1:] == ["--write-catalog"]:
        import asyncio
        data = asyncio.run(build_catalog())
        with open(_catalog_path(), "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        return
    pending = serve_catalog()
    if pending:
        import asyncio
        asyncio.run(serve_tools(*pending))


if __name__ == "__main__":
    main()
