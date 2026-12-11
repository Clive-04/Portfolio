import type { Project } from '../../content/types'

/** A handheld cartridge: shell, grip, and a label with the project's screenshot. */
export function CartFace({ project }: { project: Project }) {
  const shot = project.screenshots[0]
  return (
    <>
      <span className="shell" /><span className="grip" /><span className="arrow" />
      <span className="label">
        {shot && <img src={shot.src} alt="" width={shot.width} height={shot.height} />}
        <b>{project.title}<i /></b>
      </span>
    </>
  )
}
