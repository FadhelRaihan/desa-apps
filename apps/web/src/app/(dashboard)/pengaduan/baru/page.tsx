import { redirect } from "next/navigation";

export default function PengaduanBaruPage() {
  redirect("/pengaduan?buat=1");
}
