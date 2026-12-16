import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Locally bundled fonts (no CDN — works offline in Electron).
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/lora";
import "@fontsource-variable/noto-sans-bengali";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/bebas-neue";
import "./index.css";
import { RouterProvider } from "react-router-dom";
import router from "./routes/routes.tsx";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext.tsx";
import TanstackProvider from "./providers/TanstackProvider.tsx";
import { Slide, ToastContainer } from "react-toastify";
import { MotionConfig } from "framer-motion";
import "react-toastify/dist/ReactToastify.css";

/** Toast container follows the active light/dark theme. */
const ThemedToastContainer: React.FC = () => {
  const { theme } = useTheme();
  return (
    <ToastContainer
      position="top-center"
      autoClose={2500}
      transition={Slide}
      hideProgressBar={false}
      newestOnTop
      closeOnClick
      rtl={false}
      pauseOnFocusLoss
      draggable
      pauseOnHover
      theme={theme === "light" ? "light" : "dark"}
    />
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TanstackProvider>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
        <ThemedToastContainer />
        <RouterProvider router={router} />
        </ThemeProvider>
      </MotionConfig>
    </TanstackProvider>
  </StrictMode>
);
