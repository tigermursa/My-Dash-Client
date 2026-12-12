import { useQuery } from "@tanstack/react-query";
import useAuth from "./useAuth";
import { fetchNavItemsByUser } from "../lib/navItemsApi";

/**
 * Feature visibility driven by the Settings navigation table:
 * a feature (e.g. /focus, /salah-tracker) is enabled unless its nav row
 * exists and isShow === false. Missing row = enabled (default).
 */
const useNavFeature = (href: string) => {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["navitems", user?._id],
    queryFn: () => fetchNavItemsByUser(user?._id as string),
    enabled: !!user?._id,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const item = (data?.data ?? []).find((i) => i.href === href);
  return {
    enabled: item ? item.isShow !== false : true,
    isLoading: !!user?._id && isLoading,
  };
};

export default useNavFeature;
