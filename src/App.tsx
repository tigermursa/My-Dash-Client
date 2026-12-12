import { Suspense, useEffect } from "react";
import { Outlet } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import SimpleLoader from "./components/Ui/Loader/SimpleLoader";
import { updateFavicon } from "./utils/faviocn";
import { usePrimaryColor } from "./hooks/usePrimaryColor";

export default function App() {
  const themeColor = usePrimaryColor();

  useEffect(() => {
    updateFavicon(themeColor);
  }, [themeColor]);

  return (
    <MainLayout>
      <Suspense fallback={<SimpleLoader />}>
        <Outlet />
      </Suspense>
    </MainLayout>
  );
}
