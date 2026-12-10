import { useState } from "react";
import { Modal, ModalBody, ModalHeader } from "@/components/base/modal/modal";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Framed, SignupForm, Unlocked } from "@/gate/view";
import type { PublicPage } from "../../server/shared";

export function Preview({ page, isOpen, onOpenChange }: { page: Required<PublicPage>; isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const [step, setStep] = useState("form");
  // Full screen on a phone, so lines wrap exactly as a visitor's will.
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="sm"
      overlayClassName="p-0 sm:p-6"
      className="h-(--visual-viewport-height) rounded-none border-0 sm:h-[min(52rem,calc(var(--visual-viewport-height)-3rem))] sm:rounded-3xl sm:border"
    >
      <ModalHeader title="Preview" />
      <ModalBody className="flex flex-col gap-3 px-0">
        <SegmentedControl className="mx-4 self-start" aria-label="Step" selectedKeys={[step]} onSelectionChange={(keys) => setStep(String([...keys][0]))}>
          <SegmentedControlItem id="form">Before sign up</SegmentedControlItem>
          <SegmentedControlItem id="reward">After sign up</SegmentedControlItem>
        </SegmentedControl>
        <div key={step} className="min-h-0 flex-1 overflow-y-auto border-t border-separator-border bg-background-primary-default text-text-primary">
          {/* Look, don't touch: inert also keeps the browser from offering to autofill these fields. */}
          <div inert className="h-full">
            <Framed value>{step === "form" ? <SignupForm page={page} /> : <Unlocked page={page} />}</Framed>
          </div>
        </div>
        {step === "reward" && page.reward.type === "redirect" && (
          <p className="px-4 text-caption-1-medium break-all text-text-tertiary">
            They're sent straight to {page.reward.url || "your link"}.
          </p>
        )}
      </ModalBody>
    </Modal>
  );
}
