import { describe, expect, test } from "bun:test";
import { draftCounterpartyNotice } from "./notices";

const base = {
  recipientId: "seller",
  actorId: "buyer",
  actorName: "林园",
  orderId: "ord_1",
  title: "计量笔记",
  listingKind: "RESOURCE",
};

describe("draftCounterpartyNotice", () => {
  test("does not notify the actor about their own action", () => {
    expect(draftCounterpartyNotice({ ...base, recipientId: "buyer", actorId: "buyer", event: "placed" })).toBeNull();
  });

  test("a substitute order tells the publisher it was taken", () => {
    const notice = draftCounterpartyNotice({
      ...base,
      listingKind: "SUBSTITUTE",
      event: "placed",
      title: "2026-09-25 上午第 1-2 节 代课",
    });
    expect(notice?.kind).toBe("SUBSTITUTE_TAKEN");
    expect(notice?.title).toBe("代课被接单");
    expect(notice?.href).toBe("/orders/ord_1");
    expect(notice?.body).toContain("林园");
    expect(notice?.body).toContain("等你确认");
  });

  test("a marketplace order and a reply use different copy", () => {
    const placed = draftCounterpartyNotice({ ...base, event: "placed" });
    expect(placed?.kind).toBe("ORDER_PLACED");
    expect(placed?.body).toContain("下了单");

    const reply = draftCounterpartyNotice({
      ...base,
      recipientId: "buyer",
      actorId: "seller",
      event: "message",
      snippet: "明天下午图书馆见面",
    });
    expect(reply?.kind).toBe("ORDER_MESSAGE");
    expect(reply?.userId).toBe("buyer");
    expect(reply?.body).toContain("明天下午图书馆见面");
  });

  test("a completion confirmation does not claim the order is already complete", () => {
    const notice = draftCounterpartyNotice({ ...base, event: "completion-confirmed" });
    expect(notice?.kind).toBe("ORDER_COMPLETION_CONFIRMED");
    expect(notice?.title).toBe("对方确认了交易完成");
    expect(notice?.body).toContain("双方确认状态");
  });
});
