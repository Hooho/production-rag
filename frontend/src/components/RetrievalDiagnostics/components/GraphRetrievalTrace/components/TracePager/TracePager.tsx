import { TablePagination } from "../../../../../Table/Table";
import { PAGE_SIZE } from "../../constants";

export function TracePager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <TablePagination
      page={page}
      pageSize={PAGE_SIZE}
      total={total}
      onPageChange={onPage}
    />
  );
}
