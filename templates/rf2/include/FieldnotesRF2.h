#ifndef FIELDNOTES_RF2_H
#define FIELDNOTES_RF2_H
#include <stddef.h>
#include <stdint.h>

int rf2_eval(const uint32_t *data, size_t words, uint32_t count, uint32_t *out, uint32_t *work);
#endif
