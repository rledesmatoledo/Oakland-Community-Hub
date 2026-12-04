import { useState } from 'react'
import { isRateLimited } from '@/lib/rateLimit'

// Upvote, report and delete for posts (and delete for comments). Used by the
// feed, Post detail and Your posts.
export function usePostActions({ supabase, user, onPostsChanged, onPostDeleted, onCommentsChanged }) {
  const [reportingPost, setReportingPost] = useState(null)
  const [reportedPosts, setReportedPosts] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)   // e.g. 'post-12' or 'comment-34'
  const [deleteErrors, setDeleteErrors] = useState({})

  async function toggleUpvote(post) {
    if (post.i_upvoted) {
      await supabase.from('upvotes')
        .delete().eq('post_id', post.id).eq('user_id', user.id)
    } else {
      await supabase.from('upvotes')
        .insert({ post_id: post.id, user_id: user.id })
    }
    onPostsChanged()
  }

  async function reportPost(postId, reason) {
    const { error } = await supabase.from('reports').insert({
      post_id: postId,
      user_id: user?.id,
      reason,
    })
    setReportingPost(null)
    if (error) {
      console.log(error)
      const status = isRateLimited(error) ? 'rate_limit' : 'error'
      setReportedPosts(prev => ({ ...prev, [postId]: status }))
    } else {
      setReportedPosts(prev => ({ ...prev, [postId]: 'done' }))
    }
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

  // Upvote / Report / Delete props for one post (feed card and detail)
  function actionPropsFor(post) {
    return {
      onToggleUpvote: () => toggleUpvote(post),
      isReporting: reportingPost === post.id,
      onToggleReport: () => setReportingPost(reportingPost === post.id ? null : post.id),
      onCancelReport: () => setReportingPost(null),
      reportStatus: reportedPosts[post.id],
      onReport: reason => reportPost(post.id, reason),
      deleteProps,
    }
  }

  return { actionPropsFor, deleteProps }
}
