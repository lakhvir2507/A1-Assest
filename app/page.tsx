import Scene from "@/components/Scene";
import SiteInteractive from "@/components/SiteInteractive";

export default function Home() {
  return (
    <main className="page">
      <div className="scene-layer">
        <Scene />
      </div>
      <div className="chrome-layer">
        <SiteInteractive />
      </div>
    </main>
  );
}
