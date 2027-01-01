import { useEffect, useState } from "react";
import * as usersService from "@/services/usersService";
import type { Student } from "@/types";

/** Users matching what was typed, asked to the API once the typing pauses. */
export function useUserSearch(query: string) {
  const [users, setUsers] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    const timer = setTimeout(() => {
      usersService.find(query)
        .then((found) => { if (!stale) { setUsers(found); setFailed(false); } })
        .catch(() => { if (!stale) { setUsers([]); setFailed(true); } })
        .finally(() => { if (!stale) setLoading(false); });
    }, query ? 300 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  return { users, loading, failed };
}
