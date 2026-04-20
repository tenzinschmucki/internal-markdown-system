type EmptyStateProps = {
  title: string;
  message: string;
};

export function EmptyState({ title, message }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <img src="/note-stack.svg" alt="" className="empty-state__image" />
      <h2>{title}</h2>
      <p>{message}</p>
    </div>
  );
}
