import { PartsReview } from "@/components/parts-review";
import { MOCK_PARTS_HONDA_CIVIC_2015 } from "@/lib/parts/mock";

export default function SellReviewPage() {
    return (
    <PartsReview data={MOCK_PARTS_HONDA_CIVIC_2015} />
    );
}