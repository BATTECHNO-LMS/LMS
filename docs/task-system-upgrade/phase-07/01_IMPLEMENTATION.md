# Phase 07 — GitHub integration and secure automated programming assessment

## Scope

EPROJECTO V1 only. Existing React, Express, Prisma, and PostgreSQL architecture preserved. Version 2 was not modified.

Phase 01–06 engines were re-verified before this phase.

## GitHub submissions

Students can submit a repository URL, branch, commit identifier, project description, setup instructions, and supporting documentation.

The submitted commit is frozen. Later repository changes do not rewrite the evaluated revision.

GitHub passwords and personal access tokens are rejected. Repository URLs containing credentials are rejected. The platform never asks students for GitHub passwords or broad personal tokens, and it never makes a repository public or modifies a student repository.

Where authorized read-only verification is available, the server checks repository accessibility, the submitted revision, required files, README, and available commit history. Local verification used a controlled synthetic fixture. Live GitHub credentials were not configured.

## Assessment configuration

Authorized instructors can define language, approved runtime, required files, build requirements, public tests, private tests, expected outputs, execution limits, and rubric mapping.

Private tests stay on the staff configuration record and are omitted from student task payloads.

Owner-supplied academic tests were not invented. Local verification used synthetic test names and expected outputs only.

## Secure execution

Student code is untrusted. It is not executed in the application process, on the database server, or on the unrestricted host.

This host has no Docker, WSL, gVisor, Firecracker, nsjail, or other approved isolation runtime. Ordinary containers would not be treated as sufficient isolation even if they were present.

Code execution therefore remains disabled. Repository metadata verification and manual review continue independently.

The execution gate refuses host execution, network access, secret injection, and unbounded runs. Rubric mapping stays pending until a verified isolated execution record exists. Staff cannot post a fabricated automated result.

## Results

The UI separates automatically observed results from AI recommendations. With execution disabled, build status remains not executed, and no automated grade is published.
