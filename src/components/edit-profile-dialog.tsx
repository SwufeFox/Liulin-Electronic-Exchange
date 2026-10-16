"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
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
import { Field, FieldDescription, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import { Textarea } from "@appica/ui-react/textarea";
import { updateProfileAction, type AccountState } from "@/app/actions/account";
import type { UserCardData } from "@/server/selects";
import { cn } from "@/lib/cn";

export function EditProfileDialog({ user }: { user: UserCardData }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<AccountState, FormData>(
    async (_state, formData) => {
      const result = await updateProfileAction({}, formData);
      if (result.ok) {
        setOpen(false);
        router.refresh();
      }
      return result;
    },
    {},
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "h-7 text-xs font-medium cursor-pointer"
        )}
      >
        编辑资料
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <form action={formAction}>
          <DialogHeader>
            <DialogTitle>编辑个人资料</DialogTitle>
            <DialogDescription>
              更新展示在个人主页上的身份与说明信息。
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4 py-4">
            {state.error ? (
              <Alert variant="error" layout="inline" className="p-3 text-xs">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            ) : null}

            <Field name="displayName">
              <FieldLabel>展示昵称</FieldLabel>
              <Input
                name="displayName"
                defaultValue={user.displayName}
                required
                maxLength={32}
                className="h-10"
              />
              {state.fieldErrors?.displayName ? (
                <p className="text-xs text-error mt-1">{state.fieldErrors.displayName}</p>
              ) : (
                <FieldDescription>在集市和主页公开显示的称呼。</FieldDescription>
              )}
            </Field>

            <Field name="bio">
              <FieldLabel>个人简介</FieldLabel>
              <Textarea
                name="bio"
                defaultValue={user.bio ?? ""}
                placeholder="例如：正在从零开始学数据分析，欢迎交流课业或闲置。"
                maxLength={200}
                rows={3}
              />
              {state.fieldErrors?.bio ? (
                <p className="text-xs text-error mt-1">{state.fieldErrors.bio}</p>
              ) : (
                <FieldDescription>简单介绍你的兴趣、学习方向或挂牌特色。</FieldDescription>
              )}
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field name="college">
                <FieldLabel>学院</FieldLabel>
                <Input
                  name="college"
                  defaultValue={user.college ?? ""}
                  placeholder="例如：金融学院"
                  maxLength={50}
                  className="h-10"
                />
              </Field>

              <Field name="major">
                <FieldLabel>专业</FieldLabel>
                <Input
                  name="major"
                  defaultValue={user.major ?? ""}
                  placeholder="例如：金融工程"
                  maxLength={50}
                  className="h-10"
                />
              </Field>
            </div>

            <Field name="grade">
              <FieldLabel>年级</FieldLabel>
              <Input
                name="grade"
                defaultValue={user.grade ?? ""}
                placeholder="例如：2023级 或 研究生"
                maxLength={20}
                className="h-10"
              />
            </Field>
          </DialogBody>

          <DialogFooter className="gap-2">
            <DialogClose className={buttonVariants({ variant: "outline", size: "sm" })}>
              取消
            </DialogClose>
            <Button type="submit" variant="primary" size="sm" disabled={pending}>
              {pending ? "保存中..." : "保存修改"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
