import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">페이지를 찾을 수 없어요</h1>
      <Link to="/" replace className="mapl-button mapl-button-outline">
        마플 홈
      </Link>
    </main>
  );
}
