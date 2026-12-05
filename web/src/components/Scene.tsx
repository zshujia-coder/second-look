"use client";
// Loads the WebGL county only in the browser, after the page's own content.
import dynamic from "next/dynamic";

const Scene = dynamic(() => import("./CountyScene"), {
  ssr: false,
  loading: () => (
    <div className="scene">
      <div className="scene-gl" />
    </div>
  ),
});
export default Scene;
