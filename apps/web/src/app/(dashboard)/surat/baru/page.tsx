import { redirect } from "next/navigation";

export default function SuratBaruPage() {
  redirect("/surat?ajukan=1");
}
