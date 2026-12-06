// Shared by the Me tab and the moderator page (rows from mod_queue).
export const needsReview = item => item.report_count > 0 && !item.mod_hidden
export const isHiddenNow = item => item.mod_hidden || item.auto_hidden

export async function loadNeedsReviewCount(supabase) {
  const { data, error } = await supabase.rpc('mod_queue')
  if (error) throw error
  return data.filter(needsReview).length
}
