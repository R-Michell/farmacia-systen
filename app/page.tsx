// Página raíz: redirige automáticamente al login.
// Si el usuario ya tiene sesión, el middleware lo llevará al dashboard.
import { redirect } from "next/navigation";

export default function HomePage() {
  redirect("/login");
}
