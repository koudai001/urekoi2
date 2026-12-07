import { DurableObject } from "cloudflare:workers";

// ユーザーごとに1つ。アプリを開いている間の WebSocket を持ち、届いたものをその人の端末に流す
export class UserSocket extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 接続を保つための ping には、DO を起こさずに Cloudflare が pong を返す
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  // WebSocket の接続を受け付ける（Hibernation API。やりとりがない間は DO が寝られる）
  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("WebSocket だけ受け付けます", { status: 426 });
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  // つないでいる端末全部に流す。送れない接続（切れかけなど）は飛ばし、ほかの接続には送り続ける
  async notify(event: unknown) {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(JSON.stringify(event));
      } catch {
        // 切れかけの接続や、JSON にできない中身は送れない
      }
    }
  }

  // アプリから WebSocket で送られてきたとき。送るのは HTTP なので、何もしない
  async webSocketMessage() {}

  // 相手が切ったら、こちらも閉じる（もう閉じていれば何もしない）
  async webSocketClose(ws: WebSocket) {
    try {
      ws.close(1000, "閉じました");
    } catch {
      // もう閉じている
    }
  }

  // 通信のエラーなら、接続を閉じる（アプリはつなぎ直す）
  async webSocketError(ws: WebSocket) {
    try {
      ws.close(1011, "通信のエラー");
    } catch {
      // もう閉じている
    }
  }
}
