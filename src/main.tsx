import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

// The 3D engine owns its own requestAnimationFrame loop and canvas. Rendering it inside
// React.StrictMode's development double-mount would create and tear down a WebGL context
// twice on load, so the root is mounted once, as in production.
createRoot(document.getElementById("root")!).render(<App />);
