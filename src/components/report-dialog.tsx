"use client";

import { useActionState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button, buttonVariants } from "@appica/ui-react/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@appica/ui-react/dialog";
import { Field, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@appica/ui-react/select";
import { Textarea } from "@appica/ui-react/textarea";
import { submitReportAction, type ReportState } from "@/app/actions/social";
import { REPORT_REASONS, REPORT_REASON_META } from "@/lib/domain";
import { FlagIcon } from "@appica/icons-react";

const REASON_ITEMS: Record<string, string> = Object.fromEntries(
  REPORT_REASONS.map((value) => [value, REPORT_REASON_META[value].label]),
);

export function ReportDialog({
  targetId,
  postId,
}: {
  targetId: string;
  postId: string;
}) {
  const [state, formAction, pending] = useActionState<ReportState, FormData>(
    submitReportAction,
    {},
  );

  return (
    <Dialog>
      <DialogTrigger className="inline-flex items-center gap-1.5 text-xs text-foreground-subtle transition-colors hover:text-error-emphasis">
        <FlagIcon className="size-3.5" />
        举报这条内容
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>举报内容</DialogTitle>
          <DialogDescription>
            举报会被记录并交由管理员处理。恶意举报可能导致账号受限。
          </DialogDescription>
        </DialogHeader>

        {state.success ? (
          <DialogBody>
            <Alert variant="success" layout="inline" className="p-3">
              <AlertDescription className="text-xs leading-5">
                举报已提交。管理员会尽快核查，感谢你帮助维护 LLeeX 的内容安全。
              </AlertDescription>
            </Alert>
          </DialogBody>
        ) : (
          <form action={formAction}>
            <input type="hidden" name="targetType" value="POST" />
            <input type="hidden" name="targetId" value={targetId} />
            <input type="hidden" name="postId" value={postId} />

            <DialogBody className="space-y-4">
              <Field name="reason">
                <FieldLabel>举报理由</FieldLabel>
                <Select name="reason" items={REASON_ITEMS} defaultValue="INFRINGEMENT">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_REASONS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {REPORT_REASON_META[value].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field name="detail">
                <FieldLabel>补充说明</FieldLabel>
                <Textarea
                  name="detail"
                  rows={3}
                  placeholder="请描述具体问题，例如侵权来源、文件异常等。"
                />
              </Field>

              <Field name="contact">
                <FieldLabel>你的联系方式（侵权投诉建议填写）</FieldLabel>
                <Input name="contact" placeholder="邮箱或其他可联系到你的方式" />
              </Field>

              {state.error ? (
                <Alert variant="error" layout="inline" className="p-3">
                  <AlertDescription className="text-xs">{state.error}</AlertDescription>
                </Alert>
              ) : null}
            </DialogBody>

            <DialogFooter>
              <DialogClose className={buttonVariants({ variant: "outline", size: "sm" })}>
                取消
              </DialogClose>
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? "提交中……" : "提交举报"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}