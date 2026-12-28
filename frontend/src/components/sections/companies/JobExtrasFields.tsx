"use client";

import { useEffect, useState } from "react";
import type { FieldErrors, UseFormRegister, UseFormWatch } from "react-hook-form";
import { HIRING_PROCESSES, JOB_LEVELS, JOB_WORK_MODES } from "@/lib/constants";
import { testsApi } from "@/lib/endpoints/tests";
import type { OpportunityValues } from "@/lib/validators";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

interface Props {
  register: UseFormRegister<OpportunityValues>;
  errors: FieldErrors<OpportunityValues>;
  watch: UseFormWatch<OpportunityValues>;
}

/** Phase 3 job fields: work mode (#40), salary range (#66), abroad (#71), hiring process (#43). */
export function JobExtrasFields({ register, errors, watch }: Props) {
  const process = watch("hiring_process");
  const needsTest = process === "test" || process === "test_and_interview";
  const needsInterview = process === "interview" || process === "test_and_interview";
  const [tests, setTests] = useState<Array<{ value: string; label: string }>>([]);

  useEffect(() => {
    if (!needsTest) return;
    testsApi
      .forJobs()
      .then((list) => setTests(list.map((t) => ({ value: t.id, label: `${t.title} (${t.skill}, ${t.level}) · ${t.creator_label}` }))))
      .catch(() => setTests([]));
  }, [needsTest]);

  return (
    <>
      <FormField id="opp-level" label="Who do you want for this job?" error={errors.level?.message}
        hint="Intern, Beginner, Intermediate or Expert. It shows on the job.">
        <Select id="opp-level" options={JOB_LEVELS} placeholder="Any level" {...register("level")} />
      </FormField>
      <FormField id="opp-work-mode" label="Work mode" required error={errors.work_mode?.message}>
        <Select id="opp-work-mode" options={JOB_WORK_MODES} {...register("work_mode")} />
      </FormField>
      <FormField id="opp-salary-min" label="Salary from (PKR / month)" error={errors.salary_min?.message} hint="Jobs with a salary range get more applicants.">
        <Input id="opp-salary-min" inputMode="numeric" placeholder="50000" {...register("salary_min")} />
      </FormField>
      <FormField id="opp-salary-max" label="Salary to (PKR / month)" error={errors.salary_max?.message}>
        <Input id="opp-salary-max" inputMode="numeric" placeholder="70000" {...register("salary_max")} />
      </FormField>
      <div className="md:col-span-2 lg:col-span-3 flex flex-wrap gap-x-6">
        <Checkbox id="opp-negotiable" label="Salary is negotiable" {...register("salary_negotiable")} />
        <Checkbox id="opp-abroad" label="Company is abroad (remote job from Pakistan)" {...register("is_abroad")} />
      </div>
      <FormField id="opp-process" label="Hiring process" hint="Optional. Applicants see this before they apply." error={errors.hiring_process?.message}>
        <Select id="opp-process" options={HIRING_PROCESSES} {...register("hiring_process")} />
      </FormField>
      {needsTest && (
        <FormField id="opp-test" label="Skill test" required error={errors.test_id?.message}
          hint={tests.length ? "Your own approved tests or the website's tests." : "No approved tests yet. Create one under Skill tests."}>
          <Select id="opp-test" options={tests} placeholder="Choose a test" {...register("test_id")} />
        </FormField>
      )}
      {needsInterview && (
        <FormField id="opp-interview" label="Interview">
          <Select id="opp-interview" options={[{ value: "online", label: "Online" }, { value: "office", label: "At the office" }]} {...register("interview_mode")} />
        </FormField>
      )}
    </>
  );
}
