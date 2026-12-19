import { useEffect, useState } from 'react'
import { isRateLimited } from '@/lib/rateLimit'

// Upvote, report, delete and mute for posts (report and delete for comments). Used by
// the feed, Post detail and Your posts.
// onPostChanged(id), if given, refreshes just that post after an upvote; otherwise
// onPostsChanged() reloads the list.
export function usePostActions({ supabase, user, onPostsChanged, onPostChanged, onPostDeleted, onCommentsChanged }) {
  // Keys look like 'post-12' or 'comment-34'
  const [reporting, setReporting] = useState(null)
  const [reportStatuses, setReportStatuses] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [deleteErrors, setDeleteErrors] = useState({})
  const [mutes, setMutes] = useState({})   // post id -> true/false, once checked
  const [savingMute, setSavingMute] = useState(null)   // post id
  const [muteNotice, setMuteNotice] = useState(null)   // { postId, key, error }

  // The "Muted" confirmation goes away on its own
  useEffect(() => {
    if (!muteNotice) return
    const timer = setTimeout(() => setMuteNotice(null), 3000)
    return () => clearTimeout(timer)
  }, [muteNotice])

  // Checked when the "···" menu opens. RLS returns only the user's own mutes.
  async function checkMute(postId) {
    if (mutes[postId] !== undefined) return
    const { data, error } = await supabase
      .from('notification_mutes')
      .select('post_id')
      .eq('post_id', postId)
      .maybeSingle()
    if (error) {
      console.log(error)
      return
    }
    setMutes(prev => ({ ...prev, [postId]: Boolean(data) }))
  }

  async function toggleMute(postId) {
    setSavingMute(postId)
    const { data, error } = await supabase.rpc('toggle_post_mute', { post_id: postId })
    setSavingMute(null)
    if (error) {
      console.log(error)
      setMuteNotice({ postId, key: 'menu.muteError', error: true })
      return
    }
    // The answer is the new state, even if another device changed it meanwhile
    setMutes(prev => ({ ...prev, [postId]: data === true }))
    setMuteNotice({ postId, key: data === true ? 'menu.muted' : 'menu.unmuted' })
  }

  async function toggleUpvote(post) {
    if (post.i_upvoted) {
      await supabase.from('upvotes')
        .delete().eq('post_id', post.id).eq('user_id', user.id)
    } else {
      await supabase.from('upvotes')
        .insert({ post_id: post.id, user_id: user.id })
    }
    if (onPostChanged) onPostChanged(post.id)
    else onPostsChanged()
  }

  async function sendReport(kind, id, postId, reason) {
    const key = `${kind}-${id}`
    const { error } = await supabase.from('reports').insert({
      post_id: postId,
      user_id: user?.id,
      reason,
      ...(kind === 'comment' && { comment_id: id }),
    })
    setReporting(null)
    if (error) console.log(error)
    const status = !error ? 'done' : isRateLimited(error) ? 'rate_limit' : 'error'
    setReportStatuses(prev => ({ ...prev, [key]: status }))
  }

  async function deleteItem(kind, id, postId) {
    const key = `${kind}-${id}`
    // RLS turns someone else's delete into "0 rows", not an error, so check the count
    const { error, count } = await supabase
      .from(kind === 'post' ? 'posts' : 'comments')
      .delete({ count: 'exact' })
      .eq('id', id)
    setConfirmDelete(null)
    if (error || count === 0) {
      if (error) console.log(error)
      setDeleteErrors(prev => ({ ...prev, [key]: true }))
      return
    }
    if (kind === 'post') {
      onPostDeleted?.(id)
      onPostsChanged()
    } else {
      onCommentsChanged?.(postId)
    }
  }

  // Shared by every MoreMenu (posts and comments)
  const deleteProps = {
    confirmDelete,
    deleteErrors,
    onRequestDelete: key => {
      setConfirmDelete(key)
      setDeleteErrors(prev => ({ ...prev, [key]: false }))
    },
    onCancelDelete: () => setConfirmDelete(null),
    onDelete: deleteItem,
  }

  // For the "···" menu and ReportPicker of one post or comment
  function reportPropsFor(kind, id, postId) {
    const key = `${kind}-${id}`
    return {
      isOpen: reporting === key,
      status: reportStatuses[key],
      onToggle: () => setReporting(reporting === key ? null : key),
      onCancel: () => setReporting(null),
      onReport: reason => sendReport(kind, id, postId, reason),
    }
  }

  // Mute item in a post's "···" menu. muted is undefined until checked.
  function mutePropsFor(postId) {
    return {
      muted: mutes[postId],
      saving: savingMute === postId,
      notice: muteNotice?.postId === postId ? muteNotice : null,
      onCheck: () => checkMute(postId),
      onToggle: () => toggleMute(postId),
    }
  }

  // Upvote / Report / Delete / Mute props for one post (feed card and detail)
  function actionPropsFor(post) {
    return {
      onToggleUpvote: () => toggleUpvote(post),
      report: reportPropsFor('post', post.id, post.id),
      mute: mutePropsFor(post.id),
      deleteProps,
    }
  }

  return { actionPropsFor, reportPropsFor, deleteProps }
}
