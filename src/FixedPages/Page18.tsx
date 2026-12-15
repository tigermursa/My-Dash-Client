import MainPage from "../components/MyDuty/MainPage";

/**
 * Page-18: My Duty (`/my-duty`) — admin-only weekly duty routine.
 * Route is wrapped in AdminRoute; the schedule API re-checks the
 * admin role server-side. UI/CSS ported from the standalone
 * Duty-Times app (see components/MyDuty/MainPage.tsx).
 */
const Page18 = () => {
  return (
    <div className="ds-shell-border h-full overflow-hidden rounded-3xl border bg-[#0F1B2D]">
      <MainPage />
    </div>
  );
};

export default Page18;
