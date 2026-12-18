import { PipelineBoard } from "@/components/board/pipeline-board";
import { getCurrentMember } from "@/lib/auth";
import { getBoardData } from "@/lib/data/board";
import { getSettings } from "@/lib/data/dashboard";

// The pipeline board, across the full width.
export default async function PipelinePage() {
  const [, settings] = await Promise.all([getCurrentMember(), getSettings()]);
  const board = await getBoardData(settings.today);
  return (
        <div className="w-full p-6">
          <PipelineBoard board={board} />
        </div>
  );
}
