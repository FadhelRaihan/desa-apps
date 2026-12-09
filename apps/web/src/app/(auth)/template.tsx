export default function AuthTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-2 text-sm duration-300 ease-out">
      {children}
    </div>
  );
}
