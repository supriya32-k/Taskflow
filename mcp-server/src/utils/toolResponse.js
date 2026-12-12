export function formatToolSuccess(data) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(
          {
            success: true,
            data,
          },
          null,
          2
        ),
      },
    ],
  };
}

export function formatToolError(error) {
  const message = error?.message || 'An unexpected error occurred while executing the tool.';
  const statusCode = error?.statusCode || 500;
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify(
          {
            success: false,
            error: {
              statusCode,
              message,
              ...(error?.details ? { details: error.details } : {}),
            },
          },
          null,
          2
        ),
      },
    ],
  };
}

export function withToolErrorHandling(handler) {
  return async (args, extra) => {
    try {
      const result = await handler(args, extra);
      return formatToolSuccess(result);
    } catch (error) {
      return formatToolError(error);
    }
  };
}
