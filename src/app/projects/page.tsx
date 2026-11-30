"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import type { Project } from "@/../data/projects";
import { ImageGallery } from "@/components/image-gallery";
import Image from "next/image";

interface Repo {
  name: string;
  description: string | null;
  language: string | null;
  html_url: string;
  updated_at: string;
  stargazers_count: number;
  fork: boolean;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [repos, setRepos] = useState<Repo[]>([]);
  const [reposExpanded, setReposExpanded] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<{ slug: string } | null>(null);
  const bottomSpace = useRef<HTMLDivElement>(null);

  // Projects arrive asynchronously, so native fragment navigation alone is too early.
  useEffect(() => {
    const followFragment = () => {
      let fragment: string;
      try {
        fragment = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        setScrollTarget(null);
        return;
      }
      const project = projects.find((item) => item.slug === fragment)
        ?? projects.find((item) => item.name.toLowerCase() === fragment.toLowerCase());
      setScrollTarget(project ? { slug: project.slug } : null);
      if (project) {
        setSelectedTags([]);
        setSearchQuery("");
      }
    };
    followFragment();
    window.addEventListener("hashchange", followFragment);
    return () => window.removeEventListener("hashchange", followFragment);
  }, [projects]);

  useEffect(() => {
    if (!scrollTarget) return;
    const scrollToProject = () => {
      const element = document.getElementById(scrollTarget.slug);
      const spacer = bottomSpace.current;
      if (!element || !spacer) return;
      // Supply only the space needed to align even the last card with the top.
      spacer.style.height = "0px";
      const desiredTop = element.getBoundingClientRect().top + window.scrollY - 16;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      spacer.style.height = `${Math.max(0, Math.ceil(desiredTop - maxScroll))}px`;
      element.scrollIntoView({ block: "start", behavior: "instant" });
    };
    const frame = requestAnimationFrame(scrollToProject);
    window.addEventListener("resize", scrollToProject);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", scrollToProject);
      if (bottomSpace.current) bottomSpace.current.style.height = "0px";
    };
  }, [scrollTarget]);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await fetch("/api/projects");
        const data = await response.json();
        setProjects(data.projects ?? []);
      } catch (error) {
        console.error("Failed to fetch projects:", error);
      }
    };

    fetchProjects();
  }, []);

  // Get all unique tags from projects
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    projects.forEach((project) => {
      project.tags?.forEach((tag) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [projects]);

  // Search names and tags only, then apply the selected tag buttons.
  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesSearch = !query
        || project.name.toLowerCase().includes(query)
        || project.tags?.some((tag) => tag.toLowerCase().includes(query));
      const matchesTags = selectedTags.length === 0
        || project.tags?.some((tag) => selectedTags.includes(tag));
      return matchesSearch && matchesTags;
    });
  }, [searchQuery, selectedTags, projects]);

  const handleTagClick = (tag: string | null) => {
    setScrollTarget(null);
    if (tag === null) {
      // "All" clears the tag selection; the search stays in effect.
      setSelectedTags([]);
    } else {
      // Regular tag clicked
      setSelectedTags((prev) => {
        if (prev.includes(tag)) {
          // Remove tag if already selected
          return prev.filter((t) => t !== tag);
        } else {
          // Add tag to selection
          return [...prev, tag];
        }
      });
    }
  };

  useEffect(() => {
    const fetchRepos = async () => {
      try {
        const response = await fetch("/api/github/repos");
        const data = await response.json();
        if (data.configured && data.repos) {
          setRepos(data.repos);
        }
      } catch (error) {
        console.error("Failed to fetch repos:", error);
      }
    };

    fetchRepos();
  }, []);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight gradient-text animate-fade-in">
        Projects - FybreWorks
      </h1>
      <p className="text-slate-300 animate-fade-in-up stagger-1">
        A small selection of software I've built or worked on.
      </p>

      <div>
        <label htmlFor="project-search" className="mb-2 block text-sm text-slate-300">
          Search projects
        </label>
        <input
          id="project-search"
          type="search"
          value={searchQuery}
          onChange={(event) => {
            setScrollTarget(null);
            setSearchQuery(event.target.value);
          }}
          placeholder="Search by app name or tag"
          className="w-full rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400"
        />
      </div>

      {/* Tag Filter */}
      <div className="animate-fade-in-up stagger-2">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleTagClick(null)}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${
              selectedTags.length === 0
                ? "bg-slate-100 text-slate-900"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => handleTagClick(tag)}
              className={`rounded-full px-3 py-1 text-xs transition-colors ${
                selectedTags.includes(tag)
                  ? "bg-slate-100 text-slate-900"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredProjects.map((project, index) => (
          <article
            key={project.slug}
            id={project.slug}
            className={`card-hover scroll-mt-4 rounded-lg border border-slate-800 bg-slate-900/40 p-4 ${scrollTarget ? "" : `animate-fade-in-up stagger-${Math.min(
              index + 1,
              4,
            )}`}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <h2 className="flex items-center gap-3 text-sm font-semibold text-slate-100">
                  {project.icon && (
                    <Image src={project.icon} alt="" width={32} height={32} className="shrink-0 rounded-lg" />
                  )}
                  <a
                    href={`#${encodeURIComponent(project.slug)}`}
                    className="hover:underline underline-offset-4"
                    title={`Direct link to ${project.name}`}
                    onClick={(event) => {
                      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                      setSelectedTags([]);
                      setSearchQuery("");
                      setScrollTarget({ slug: project.slug });
                    }}
                  >
                    {project.name}
                  </a>
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {project.description}
                </p>
              </div>

              {/* Links */}
              {project.links && project.links.length > 0 && (
                <div className="flex flex-col gap-1 text-xs text-slate-300 items-end">
                  {project.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      className="link-glow hover:text-white transition-colors text-right"
                      target="_blank"
                    >
                      {link.name} →
                    </a>
                  ))}
                </div>
              )}
            </div>

            {project.images && project.images.length > 0 && (
              <ImageGallery images={project.images} />
            )}

            {/* Project Tags */}
            {project.tags && project.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </article>
        ))}

        {filteredProjects.length === 0 && (selectedTags.length > 0 || searchQuery.trim().length > 0) && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-8 text-center">
            <p className="text-slate-400">
              No projects match your search and selected tags.
            </p>
            <button
              onClick={() => {
                handleTagClick(null);
                setSearchQuery("");
              }}
              className="mt-2 text-sm text-slate-300 underline underline-offset-2 hover:text-white"
            >
              Show all projects
            </button>
          </div>
        )}
      </div>

      {/* GitHub Repositories */}
      {repos.length > 0 && (
        <div className="mt-8 space-y-3">
          <button
            onClick={() => setReposExpanded(!reposExpanded)}
            className="flex items-center gap-2 text-xl font-semibold tracking-tight gradient-text animate-fade-in-up hover:opacity-80 transition-opacity"
          >
            <span
              className={`transition-transform duration-200 ${reposExpanded ? "rotate-90" : ""}`}
              style={{ WebkitTextFillColor: "#cbd5e1" }}
            >
              ▶
            </span>
            Github Public Repositories ({repos.length})
          </button>
          {reposExpanded && (
            <>
              <p className="text-slate-300 animate-fade-in-up stagger-1">
                All my public repositories on GitHub.
              </p>
              {repos
                .sort(
                  (a, b) =>
                    new Date(b.updated_at).getTime() -
                    new Date(a.updated_at).getTime(),
                )
                .map((repo, index) => (
                  <article
                    key={repo.name}
                    className={`card-hover rounded-lg border border-slate-800 bg-slate-900/40 p-4 animate-fade-in-up stagger-${Math.min(
                      index + 1,
                      4,
                    )}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-slate-100">
                          {repo.name}
                          {repo.fork && (
                            <span className="ml-2 text-xs text-slate-400">
                              (fork)
                            </span>
                          )}
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          {repo.description || "No description available"}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-300">
                          {repo.language && (
                            <span className="rounded-full bg-slate-800 px-2 py-0.5">
                              {repo.language}
                            </span>
                          )}
                          <span>⭐ {repo.stargazers_count}</span>
                        </div>
                      </div>
                      <a
                        href={repo.html_url}
                        className="link-glow text-xs text-slate-300 hover:text-white transition-colors"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        GitHub →
                      </a>
                    </div>
                  </article>
                ))}
            </>
          )}
        </div>
      )}
      <div ref={bottomSpace} aria-hidden="true" />
    </section>
  );
}
