package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantProfitabilityDTO;

import java.time.LocalDate;

public interface AccountantProfitabilityService {
    AccountantProfitabilityDTO getProfitability(LocalDate from, LocalDate to);
}