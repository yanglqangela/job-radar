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


def serve_catalog():
    """入口不导入浏览器、SDK、数据库或网络包，不创建本机状态。"""
    with open(_catalog_path(), encoding="utf-8") as f:
        catalog = json.load(f)
    handshake = []
    for raw in sys.stdin.buffer:
        try:
            msg = json.loads(raw)
        except (ValueError, RecursionError):
            return handshake, raw
        if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0":
            return handshake, raw
        method = msg.get("method")
        args = msg.get("params") or {}
        if not isinstance(args, dict):
            return handshake, raw
        if method == "notifications/initialized" and len(handshake) == 1 and "id" not in msg:
            handshake.append(raw)
            continue
        if not isinstance(msg.get("id"), (str, int)):
            return handshake, raw
        if method == "initialize" and not handshake:
            if not all(key in args for key in ("protocolVersion", "capabilities", "clientInfo")):
                return handshake, raw
            result = catalog["initialize"].copy()
            if args["protocolVersion"] in catalog["versions"]:
                result["protocolVersion"] = args["protocolVersion"]
            handshake.append(raw)
        elif method == "tools/list" and len(handshake) == 2 and not args.get("cursor"):
            result = catalog[method]
        elif method == "ping":
            result = {}
        elif method in ("resources/list", "resources/templates/list", "prompts/list") and len(handshake) == 2:
            # 本服务不暴露任何资源或提示词。保持空闲客户端无需加载 Python 依赖。
            result = {{"resources/list": "resources", "resources/templates/list": "resourceTemplates",
                       "prompts/list": "prompts"}[method]: []}
        else:
            return handshake, raw
        response = {"jsonrpc": "2.0", "id": msg["id"], "result": result}
        sys.stdout.buffer.write((json.dumps(response, ensure_ascii=False) + "\n").encode("utf-8"))
        sys.stdout.buffer.flush()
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
