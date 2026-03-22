export function useAppToast() {
  const toast = useToast()

  function addError(message: string) {
    toast.add({
      title: 'Error',
      description: message,
      color: 'error',
    })
  }

  function addSuccess(message: string) {
    toast.add({
      title: 'Success',
      description: message,
      color: 'success',
    })
  }

  return { addError, addSuccess }
}
