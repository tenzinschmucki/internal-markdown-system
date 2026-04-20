import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type MarkdownPreviewProps = {
  content: string;
};

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  return (
    <article className="markdown-preview">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content || "_Nothing written yet._"}</ReactMarkdown>
    </article>
  );
}
