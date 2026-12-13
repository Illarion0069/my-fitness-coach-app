// Server-side relationship check for every trainer action that targets a client.
// The service-role client is used only after the caller's JWT and trainer role
// have already been verified by the calling function.
// deno-lint-ignore no-explicit-any
export async function isAssignedClient(
  admin: any,
  trainerUserId: string,
  clientUserId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("profiles")
    .select("user_id")
    .eq("user_id", clientUserId)
    .eq("trainer_user_id", trainerUserId)
    .maybeSingle();
  return !error && !!data;
}
