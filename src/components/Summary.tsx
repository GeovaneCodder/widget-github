interface Props { total: number; username: string; error: string | null }

export function Summary({ total, username, error }: Props) {
  return (
    <div className="mb-1 text-[11px] opacity-80">
      {username ? <span>@{username} · </span> : null}
      <span>{total.toLocaleString("pt-BR")} contribuições nos últimos 12 meses</span>
      {error && <span role="alert" className="ml-2 text-red-500">{error}</span>}
    </div>
  );
}
