interface AuthHeadingProps {
  title: string;
  description: string;
}

export function AuthHeading({ title, description }: AuthHeadingProps) {
  return (
    <div className="grid gap-1">
      <h1 className="text-pms-auth-title">{title}</h1>
      <p className="text-pms-body text-muted-foreground">{description}</p>
    </div>
  );
}
