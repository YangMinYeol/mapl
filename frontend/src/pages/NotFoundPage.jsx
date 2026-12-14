import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="grid min-h-[70svh] place-items-center px-4 py-16 text-center">
      <div className="flex flex-col items-center gap-4">
        <p className="text-sm font-semibold text-deep-green">404</p>
        <h1 className="text-2xl font-semibold">페이지를 찾을 수 없어요</h1>
        <p>주소를 확인하거나 마플 홈으로 돌아가 주세요.</p>
        <Link to="/" replace className="mapl-button mapl-button-outline">
          마플 홈으로
        </Link>
      </div>
    </main>
  );
}
