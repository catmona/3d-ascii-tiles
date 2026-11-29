using SpacetimeDB;

public static partial class Module
{
    const int MaxMessages = 300;
    const int MaxMessageLength = 280;
    const long ChatIntervalMicros = 350_000;

    public static void SystemMessage(ReducerContext ctx, string text) => InsertMessage(ctx, ctx.Identity, text, MsgChannel.System);

    static void InsertMessage(ReducerContext ctx, Identity sender, string text, MsgChannel channel)
    {
        ctx.Db.message.Insert(new Message { Sender = sender, Text = text, Sent = ctx.Timestamp, Channel = channel });

        // Trim history: delete the oldest rows beyond the cap.
        ulong count = ctx.Db.message.Count;
        if (count <= MaxMessages) return;
        var ids = new List<ulong>();
        foreach (var m in ctx.Db.message.Iter()) ids.Add(m.Id);
        ids.Sort();
        for (int i = 0; i < ids.Count - MaxMessages; i++) ctx.Db.message.Id.Delete(ids[i]);
    }

    [Reducer]
    public static void SendMessage(ReducerContext ctx, string text)
    {
        text = (text ?? "").Trim();
        if (text.Length == 0) throw new Exception("Message cannot be empty.");
        if (text.Length > MaxMessageLength) throw new Exception($"Messages are limited to {MaxMessageLength} characters.");

        var p = Me(ctx);
        long now = ctx.Timestamp.MicrosecondsSinceUnixEpoch;
        if (now - p.LastChatMicros < ChatIntervalMicros) throw new Exception("Slow down!");
        p.LastChatMicros = now;
        ctx.Db.player.Identity.Update(p);

        if (text.StartsWith('/'))
        {
            int space = text.IndexOf(' ');
            string cmd = (space < 0 ? text : text[..space]).ToLowerInvariant();
            string arg = space < 0 ? "" : text[(space + 1)..].Trim();
            switch (cmd)
            {
                case "/nick":
                case "/name":
                    SetName(ctx, arg);
                    return;
                case "/color":
                case "/colour":
                    SetColor(ctx, arg);
                    return;
                case "/me":
                    if (arg.Length == 0) throw new Exception("Usage: /me waves");
                    InsertMessage(ctx, ctx.Sender, arg, MsgChannel.Emote);
                    return;
                case "/roll":
                    int sides = 20;
                    if (arg.Length > 0 && (!int.TryParse(arg.TrimStart('d', 'D'), out sides) || sides < 2 || sides > 1000))
                        throw new Exception("Usage: /roll [sides]");
                    InsertMessage(ctx, ctx.Sender, $"rolls a d{sides}: {ctx.Rng.Next(1, sides + 1)}", MsgChannel.Emote);
                    return;
                default:
                    throw new Exception($"Unknown command {cmd}. Try /help.");
            }
        }

        InsertMessage(ctx, ctx.Sender, text, MsgChannel.Global);
    }
}
