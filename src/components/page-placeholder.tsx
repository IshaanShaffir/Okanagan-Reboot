type PagePlaceholderProps = {
  title: string;
  description: string;
  issue?: string;
};

/** Temporary page body used until the real feature page is built. */
export function PagePlaceholder({ title, description, issue }: PagePlaceholderProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted-foreground">{description}</p>
      {issue && (
        <p className="mt-6 text-sm text-muted-foreground">
          Placeholder — built in {issue}.
        </p>
      )}
    </div>
  );
}
