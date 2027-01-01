"use client";

import React, { useEffect, useState } from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import Select from "@/components/Select";
import * as authService from "@/services/authenticationService";

type Props = {
  university: string;
  onUniversity: (name: string) => void;
  /** Without these it only asks for the university. */
  degree?: string;
  onDegree?: (degree: string) => void;
  labelSx: SxProps<Theme>;
  inputSx: SxProps<Theme>;
};

/** University and degree, from the lists RPL has. Typed by hand if they can't be loaded. */
export default function UniversitySelect({ university, onUniversity, degree = "", onDegree, labelSx, inputSx }: Props) {
  const [universities, setUniversities] = useState<authService.University[] | null>([]);

  useEffect(() => {
    authService.getUniversities().then(setUniversities).catch(() => setUniversities(null));
  }, []);

  const field = (id: string, label: string, value: string, options: string[] | null, onChange: (value: string) => void) => (
    <Box>
      <Box component="label" htmlFor={id} sx={labelSx}>{label}</Box>
      {options ? (
        <Select id={id} value={value} required sx={inputSx} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}>
          <option value="" disabled>Seleccioná…</option>
          {/* What was saved before stays, even if it is not on the list. */}
          {value && !options.includes(value) && <option value={value}>{value}</option>}
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </Select>
      ) : (
        <Box component="input" id={id} value={value} required sx={inputSx} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)} />
      )}
    </Box>
  );

  return (
    <>
      {field("university", "Universidad", university, universities && universities.map((u) => u.name), (name) => {
        onUniversity(name);
        if (onDegree && !universities?.find((u) => u.name === name)?.degrees.includes(degree)) onDegree(universities ? "" : degree);
      })}
      {onDegree && field("degree", "Carrera", degree, universities && (universities.find((u) => u.name === university)?.degrees ?? []), onDegree)}
    </>
  );
}
