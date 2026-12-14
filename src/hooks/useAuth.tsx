import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../lib/authApi";

const useAuth = () => {
  const userId = localStorage.getItem("userIdMydash");

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["user", userId],
    queryFn: () => (userId ? getUserById(userId) : Promise.resolve(null)),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
    refetchOnReconnect: true,
    retry: false,
    enabled: !!userId,
  });

  const user = data?.data
    ? {
        _id: data.data._id,
        username: data.data.username,
        email: data.data.email,
        role: data.data.role ?? "user",
        status: data.data.status ?? "approved",
        profileImage: data.data.profileImage,
        profileImagePublicId: data.data.profileImagePublicId,
        salahTrackerEnabled: data.data.salahTrackerEnabled ?? true,
        isDemo: data.data.isDemo === true || data.data.role === "demo",
      }
    : null;

  return { user, error, isLoading, refetch };
};

export default useAuth;
