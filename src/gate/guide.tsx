import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import { useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/base/buttons/button";

// Fenced blocks are how templates are shared, so each gets a copy button.
function CodeBlock({ children }: { children?: ReactNode }) {
  const pre = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    const node = pre.current!;
    try {
      await navigator.clipboard.writeText(node.innerText.trimEnd());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Some in-app browsers block the clipboard: select the text so it can be copied by hand.
      getSelection()?.selectAllChildren(node);
    }
  }

  return (
    <div className="guide-code overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default">
      <div className="flex justify-end border-b border-separator-border p-1.5">
        <Button variant="ghost" size="small" leadingIcon={copied ? RiCheckLine : RiFileCopyLine} onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre ref={pre} style={{ margin: 0 }}>{children}</pre>
    </div>
  );
}

// react-markdown ignores raw HTML and strips javascript: links.
export const Guide = ({ body }: { body: string }) => (
  <div className="guide text-body-regular">
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
        a: ({ children, href }) => (
          <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
        ),
      }}
    >
      {body}
    </ReactMarkdown>
  </div>
);
