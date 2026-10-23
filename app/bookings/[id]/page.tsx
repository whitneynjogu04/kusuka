import BookingStatus from "./BookingStatus";

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ session_id?: string; cancelled?: string }>;
}) {
  const { id } = await params;
  const { session_id, cancelled } = await searchParams;
  return (
    <BookingStatus
      bookingId={id}
      sessionId={session_id ?? null}
      cancelled={cancelled === "1"}
    />
  );
}
