export function BrandLogo({ light = false }: { light?: boolean }) {
  return (
    <img
      className="app-brand-image"
      src={light ? "/logo-white.svg" : "/logo.svg"}
      alt="Cold Chain"
      draggable={false}
    />
  );
}
