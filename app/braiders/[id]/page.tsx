import BraiderProfile from "./BraiderProfile";

export default async function BraiderProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BraiderProfile braiderId={id} />;
}
