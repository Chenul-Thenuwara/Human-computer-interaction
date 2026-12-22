import { SignInForm } from "@/components/auth/SignInForm";

export default function AdminLoginPage() {
  return <SignInForm title="Admin sign-in" subtitle="For Prism administrators." only="admin" />;
}
