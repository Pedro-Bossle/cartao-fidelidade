export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      <span className="text-mint">&gt;</span>devbossle<span className="text-mint">_</span>
    </span>
  );
}

export function TechFooter({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-sm opacity-70 ${className}`}>
      Tecnologia{" "}
      <a href="https://devbossle.com.br" className="font-semibold underline underline-offset-4">
        Dev Bossle
      </a>
    </p>
  );
}
