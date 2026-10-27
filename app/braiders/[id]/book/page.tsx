//need to make BookForm
import BookForm from "./BookForm";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ service?: string }>;
}) {
  const { id } = await params;
  const { service } = await searchParams;
  return <BookForm braiderId={id} serviceId={service ?? null}></BookForm>;
}
