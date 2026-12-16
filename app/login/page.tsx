import { SignInButton } from "./sign-in-button";

const ERRORS: Record<string, string> = {
  not_allowed:
    "That Google account isn't on the dashboard's access list. Sign in with your flagship.agency account, or ask Meredith for access.",
  sign_in_failed: "Sign-in didn't finish. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;

  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 p-6">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-lg font-semibold text-zinc-900">Flagship Sales Dashboard</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">Sign in with your flagship.agency Google account.</p>
        {message && (
          <p role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            {message}
          </p>
        )}
        <SignInButton />
      </div>
    </main>
  );
}
